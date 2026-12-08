# Retriq

Retriq is a document question-answering application for PDF and DOCX files. It extracts document text, creates vector embeddings, retrieves the most relevant sections for each question, and sends that context to an OpenRouter model for a concise answer.

The project includes a FastAPI backend and a responsive static frontend. Users can upload a document or use the existing URL-based API endpoint.

## Features

- Upload PDF or DOCX documents through a drag-and-drop browser interface
- Detect PDF and DOCX content from file bytes
- Extract text from PDF pages and DOCX paragraphs
- Split documents into overlapping word-based chunks
- Generate embeddings with `sentence-transformers/all-MiniLM-L6-v2`
- Retrieve the top 5 relevant chunks from Chroma Cloud
- Answer multiple questions with OpenRouter
- Display each question and answer together in the frontend
- Support plain-text questions, separate question lines, or JSON arrays
- Remove temporary request data from Chroma after answers are generated

## How it works

```text
PDF/DOCX -> text extraction -> overlapping chunks -> Chroma Cloud embeddings
                                                            |
Question -> question embedding -> top-k retrieval ----------+
                                                            |
                                  retrieved context -> OpenRouter -> answer
```

For uploaded files, the backend creates a request-specific Chroma collection entry and deletes its records when processing finishes. A collection named `policies` is used, with a unique `request_id` separating concurrent requests.

## Tech stack

| Area | Technology |
| --- | --- |
| API | FastAPI, Uvicorn |
| Configuration | Pydantic Settings |
| Document parsing | pdfplumber, python-docx |
| Embeddings | Sentence Transformers |
| Vector storage and retrieval | Chroma Cloud |
| Answer generation | OpenRouter SDK |
| Interface | HTML, Tailwind CSS browser CDN, vanilla JavaScript |

## Project layout

```text
Retriq/
|-- backend/
|   |-- app/
|   |   |-- api/routes.py              # Upload and URL-query endpoints
|   |   |-- core/config.py             # Environment-backed settings
|   |   |-- core/pipeline.py           # RAG pipeline orchestration
|   |   |-- models/schemas.py          # API request and response models
|   |   `-- services/
|   |       |-- document_loader.py     # PDF/DOCX detection and extraction
|   |       |-- embedder.py            # Chunking and Chroma indexing
|   |       |-- embedding_model.py     # Cached Sentence Transformer loader
|   |       |-- retriever.py           # Chroma similarity search
|   |       `-- llm.py                 # OpenRouter answer generation
|   |-- main.py                        # FastAPI entry point
|   |-- requirements.txt               # pip dependencies
|   |-- pyproject.toml                 # Python project metadata
|   |-- render.yml                     # Render deployment configuration
|   |-- startup.txt                    # Azure/Gunicorn startup command
|   |-- startup.sh                     # Azure startup script
|   `-- .env.example                   # Environment variable template
|-- frontend/
|   |-- index.html                     # Application UI
|   |-- script.js                      # Upload, submission, and response handling
|   `-- style.css                      # Dark theme and page-specific styles
`-- README.md
```

## Getting started

### Prerequisites

- Python 3.11, 3.12, or 3.13
- OpenRouter API key
- Chroma Cloud credentials
- Hugging Face token only if the embedding model requires authenticated access

### 1. Configure the backend

From the repository root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

On macOS or Linux:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Update `backend/.env`:

```env
OPENROUTER_API_KEY="your_openrouter_api_key"
OPENROUTER_MODEL="openrouter/auto"
CHROMA_API_KEY="your_chroma_api_key"
CHROMA_TENANT="your_chroma_tenant_id"
CHROMA_DATABASE="your_chroma_database_name"

HF_TOKEN="your_huggingface_token" # optional
EMBEDDING_MODEL_NAME="sentence-transformers/all-MiniLM-L6-v2"
```

The embedding model is downloaded the first time `SentenceTransformer` is initialized.

### 2. Start the backend

From `backend/`:

```bash
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

The API is available at `http://127.0.0.1:8000`. Interactive documentation is available at `http://127.0.0.1:8000/docs`.

### 3. Open the frontend

Open `frontend/index.html` in a browser while the backend is running. The frontend submits uploads to:

```text
http://127.0.0.1:8000/api/v1/query/upload
```

Select a PDF or DOCX, enter one or more questions, and choose **Ask Retriq**. Questions may be plain text on separate lines or a JSON array such as `["What is the effective date?", "How is it terminated?"]`.

## API reference

### `GET /`

Returns a short service welcome message.

### `GET /health`

Returns a health status for deployment checks.

```json
{
  "status": "ok",
  "app": "Retriq Query System"
}
```

### `POST /api/v1/query/upload`

Accepts a multipart PDF or DOCX upload and one or more questions.

| Form field | Type | Description |
| --- | --- | --- |
| `file` | file | PDF or DOCX document |
| `questions` | string | One question, newline-separated questions, or a JSON array of strings |

Example:

```bash
curl -X POST http://127.0.0.1:8000/api/v1/query/upload \
  -F "file=@./document.pdf" \
  -F 'questions=["What is the effective date?", "How can the agreement be terminated?"]'
```

### `POST /api/v1/query/run`

Fetches a PDF or DOCX URL and answers a list of questions.

```json
{
  "documents": "https://example.com/document.pdf",
  "questions": [
    "What is the termination clause?"
  ]
}
```

Both query endpoints return:

```json
{
  "answers": [
    "The answer to the first question.",
    "The answer to the second question."
  ]
}
```

## Configuration

Settings are defined in `backend/app/core/config.py` and can be provided through `backend/.env` or environment variables.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | empty | OpenRouter API key; required for answer generation |
| `OPENROUTER_MODEL` | `openrouter/auto` | OpenRouter model identifier |
| `CHROMA_API_KEY` | empty | Chroma Cloud API key |
| `CHROMA_TENANT` | empty | Chroma Cloud tenant |
| `CHROMA_DATABASE` | empty | Chroma Cloud database name |
| `HF_TOKEN` | empty | Optional Hugging Face access token |
| `HUGGINGFACE_HUB_TOKEN` | empty | Alternative Hugging Face token variable |
| `EMBEDDING_MODEL_NAME` | `sentence-transformers/all-MiniLM-L6-v2` | Sentence Transformer model |

Chunk settings are code defaults:

| Setting | Default |
| --- | --- |
| Chunk size | 500 words |
| Chunk overlap | 50 words |
| Retrieved chunks | 5 |

## Deployment

### Render

`backend/render.yml` defines a Python web service that:

- Installs `backend/requirements.txt`
- Starts Uvicorn on port `8000`
- Uses `/health` as the health-check path

Set `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `CHROMA_API_KEY`, `CHROMA_TENANT`, and `CHROMA_DATABASE` in the Render environment. Configure `HF_TOKEN` or `EMBEDDING_MODEL_NAME` only when needed.

### Frontend hosting

The frontend can be hosted as static files. Update the fetch URL in `frontend/script.js` if the backend is deployed at a different origin.

The backend currently allows cross-origin requests from every origin. Restrict `allow_origins` in `backend/main.py` before exposing it to the public.

## Current limitations

- Scanned PDFs without selectable text are not OCR processed.
- Tables, images, headers, and complex formatting may not survive text extraction completely.
- DOCX extraction currently uses paragraph text and does not separately reconstruct tables.
- Large documents require more processing because the model encodes every chunk for each request.
- Chroma Cloud credentials are required; the pipeline does not use local Chroma storage.
- Answer quality depends on extraction quality, retrieved context, and the selected OpenRouter model.
- The URL endpoint downloads a user-provided server-side URL; restrict or protect this endpoint before public deployment.
