# Hosting Fable Grove Audio on Cloudflare R2

The 399 compressed MP3 narrations (~1.46 GB / 1,497.75 MB) are kept out of GitHub so the repository stays lightweight for GitHub Pages. Cloudflare R2's free tier includes **10 GB of storage** and **zero egress fees**, making it ideal for serving the full audio library.

## 1. Create the R2 Bucket
1. Sign in to the [Cloudflare Dashboard](https://dash.cloudflare.com/) and open **R2 Object Storage**.
2. Click **Create bucket**, name it `fable-grove-audio`, and leave location on **Automatic**.

## 2. Enable Public Read Access
1. Open the `fable-grove-audio` bucket → **Settings**.
2. Under **Public Access**, either:
   - Connect a custom domain (recommended), e.g. `audio.yourdomain.com`, **or**
   - Enable the **Public Development URL** (`https://pub-<id>.r2.dev`).
3. Under **CORS Policy**, add:
   ```json
   [
     {
       "AllowedOrigins": [
         "https://jmrunkle.github.io",
         "http://localhost:8765"
       ],
       "AllowedMethods": ["GET", "HEAD"],
       "AllowedHeaders": ["Range"],
       "ExposeHeaders": ["Content-Length", "Content-Range", "Accept-Ranges"],
       "MaxAgeSeconds": 86400
     }
   ]
   ```

## 3. Create an R2 API Token (Upload Only)
1. In **R2 Object Storage**, click **Manage R2 API Tokens** → **Create API token**.
2. Choose **Object Read & Write** scoped to `fable-grove-audio`.
3. Copy your **Account ID**, **Access Key ID**, and **Secret Access Key**.

## 4. Upload All MP3s with `scripts/upload_to_r2.py`
The script maps `001 - The Two Frogs.mp3` → `fables/fable_001.mp3`, sets `Content-Type: audio/mpeg` and long-term cache headers, and skips files that are already uploaded with the same byte size (so interrupted runs resume safely).

First preview the mapping (no credentials or extra packages needed):
```powershell
python scripts/upload_to_r2.py --source "C:\Users\jmrun\Downloads\Expositions_Audio_Compressed" --dry-run
```

Then install `boto3`, set your credentials for this PowerShell session, and upload:
```powershell
pip install boto3
$env:R2_ACCOUNT_ID = "<your-account-id>"
$env:R2_ACCESS_KEY_ID = "<your-access-key-id>"
$env:R2_SECRET_ACCESS_KEY = "<your-secret-access-key>"
$env:R2_BUCKET_NAME = "fable-grove-audio"

python scripts/upload_to_r2.py --source "C:\Users\jmrun\Downloads\Expositions_Audio_Compressed" --prefix "fables/"
```

## 5. Point Fable Grove at Your Bucket
Open `js/config.js` and set `AUDIO_BASE_URL` with a trailing slash:
```js
export const AUDIO_BASE_URL = "https://pub-<id>.r2.dev/fables/";
```
(Or your custom domain, e.g. `"https://audio.yourdomain.com/fables/"`.)

Commit and push `js/config.js`. All 399 fables will stream on demand (`preload="none"`), and if a recording is unavailable offline, the reader automatically falls back to the browser **🔊 Read Aloud** button.

## 6. Optional: Storybook Illustrations (Local Intel Arc GPU → R2 `images/`)
Fable Grove looks for optional WebP illustrations at `${IMAGE_BASE_URL}fable_001.webp` … `fable_399.webp` (missing images hide cleanly with no broken icons).

To generate locally on an Intel Arc GPU with OpenVINO GenAI (Python 3.12):
```powershell
py -3.12 -m venv .venv-ov
.venv-ov\Scripts\pip.exe install openvino openvino-genai pillow huggingface-hub

# Test 3 classics first
.venv-ov\Scripts\python.exe scripts/generate_fable_images.py --ids 1,120,136 --device GPU

# Or generate all 399 (resumable — skips existing .webp files)
.venv-ov\Scripts\python.exe scripts/generate_fable_images.py --device GPU
```

Then preview and upload to R2 under `images/`:
```powershell
python scripts/upload_to_r2.py --mode images --source generated_images --dry-run
python scripts/upload_to_r2.py --mode images --source generated_images --prefix "images/"
```
