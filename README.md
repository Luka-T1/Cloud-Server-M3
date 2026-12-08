# Cloud-Server-M3

A small Node.js (Express) server for receiving, validating and storing MP3 files.

## Features

- **Strict format validation:** an upload is accepted only if it has a `.mp3` extension **and** the `audio/mpeg` MIME type. After upload, the first bytes are checked for an MP3 signature (an `ID3` tag or an MPEG frame sync); files that fail the check are deleted.
- **Size limit:** at most 20 MB per file, one file per request (HTTP 413 when exceeded).
- **Safe file names:** files are stored as `<timestamp>-<random hex>.mp3`; the client-supplied name is never used.
- **Safe downloads:** stored files are served from `/files/` with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.
- **Automatic folder creation:** the `uploads/` folder is created on startup if it does not exist.
- **Legacy path:** the old `/fajlovi/...` path redirects (301) to `/files/...`.

## Install and run

Requires Node.js 18 or newer.

```bash
npm install
npm start               # listens on port 3000
PORT=8080 npm start     # use another port
```

## API

| Method | Path | Description |
|---|---|---|
| `POST` | `/upload` | Multipart upload; the file goes in the `mp3` form field |
| `GET` | `/files/<name>` | Download a stored file |

## Examples

Upload a file:

```bash
curl -F "mp3=@song.mp3;type=audio/mpeg" http://localhost:3000/upload
# File uploaded successfully: /files/1796731509196-31a39d98125af222.mp3
```

Download it:

```bash
curl -OJ http://localhost:3000/files/1796731509196-31a39d98125af222.mp3
```

A non-MP3 file is rejected with HTTP 400:

```bash
curl -F "mp3=@page.html;type=audio/mpeg" http://localhost:3000/upload
# Only MP3 files are allowed!
```

## License

[MIT](LICENSE)
