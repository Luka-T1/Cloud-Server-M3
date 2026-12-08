const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const uploadDir = path.join(__dirname, 'uploads');
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

// The stored name never contains anything from the client: timestamp + random suffix + fixed extension.
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.mp3`)
});

// Restriction: only files with BOTH an .mp3 extension AND the audio/mpeg MIME type are accepted
const fileFilter = (req, file, cb) => {
    const hasMp3Extension = path.extname(file.originalname).toLowerCase() === '.mp3';
    if (file.mimetype === 'audio/mpeg' && hasMp3Extension) {
        cb(null, true);
    } else {
        const err = new Error('Only MP3 files are allowed!');
        err.status = 400;
        cb(err, false);
    }
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: MAX_FILE_SIZE, files: 1 }
});

// Checks the first bytes of the file: an ID3v2 tag ("ID3") or an MPEG frame sync (11 set bits, 0xFFE)
async function hasMp3Signature(filePath) {
    const handle = await fs.promises.open(filePath, 'r');
    try {
        const header = Buffer.alloc(3);
        const { bytesRead } = await handle.read(header, 0, 3, 0);
        if (bytesRead < 3) return false;
        const isId3 = header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33;
        const isFrameSync = header[0] === 0xFF && (header[1] & 0xE0) === 0xE0;
        return isId3 || isFrameSync;
    } finally {
        await handle.close();
    }
}

// Serve stored files as downloads only, never as content the browser may render
app.use('/files', express.static(uploadDir, {
    index: false,
    dotfiles: 'ignore',
    setHeaders: (res) => {
        res.setHeader('Content-Disposition', 'attachment');
        res.setHeader('X-Content-Type-Options', 'nosniff');
    }
}));

// Old route name kept as a redirect so existing links keep working
app.use('/fajlovi', (req, res) => res.redirect(301, '/files' + req.url));

app.post('/upload', upload.single('mp3'), async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).send('No file uploaded. Send an MP3 in the "mp3" form field.');
        }
        if (!(await hasMp3Signature(req.file.path))) {
            await fs.promises.unlink(req.file.path);
            return res.status(400).send('The file is not a valid MP3.');
        }
        res.send(`File uploaded successfully: /files/${req.file.filename}`);
    } catch (err) {
        next(err);
    }
});

// Error handler for rejected uploads and unexpected failures
app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }
    if (err instanceof multer.MulterError) {
        const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
        const message = err.code === 'LIMIT_FILE_SIZE'
            ? `File is too large (limit is ${MAX_FILE_SIZE / (1024 * 1024)} MB).`
            : err.message;
        return res.status(status).send(message);
    }
    if (err.status === 400) {
        return res.status(400).send(err.message);
    }
    console.error(err);
    res.status(500).send('Internal server error.');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Cloud-Server-M3 is running on port ${PORT}`));
