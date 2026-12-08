from uuid import uuid4

import chromadb
from chromadb.api.types import Metadata

from app.core.config import settings
from app.services.embedding_model import get_embedding_model

"""
Embedding service for converting text into vector representations and storing them in Chroma.
"""
model = get_embedding_model()


# chunk_text and build_index are used in the pipeline to prepare documents for retrieval.
def chunk_text(text: str) -> list[str]:
    """Split text into overlapping chunks."""
    words = text.split()
    chunks = []
    size = settings.chunk_size
    overlap = settings.chunk_overlap

    for i in range(0, len(words), size - overlap):
        chunk = " ".join(words[i:i + size])
        if chunk.strip():
            chunks.append(chunk)
    return chunks


def build_index(chunks: list[str]):
    """Embed chunks and store them in the Chroma Cloud collection."""
    client = chromadb.CloudClient(
        api_key=settings.chroma_api_key,
        tenant=settings.chroma_tenant,
        database=settings.chroma_database,
    )
    collection = client.get_or_create_collection(name="policies")
    request_id = uuid4().hex
    embeddings = model.encode(chunks, show_progress_bar=False).tolist()
    ids = [f"{request_id}-{i}" for i in range(len(chunks))]
    metadatas: list[Metadata] = [{"request_id": request_id} for _ in chunks]

    collection.add(
        ids=ids,
        documents=chunks,
        embeddings=embeddings,
        metadatas=metadatas,
    )
    return collection, request_id
