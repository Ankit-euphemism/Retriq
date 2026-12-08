from app.core.config import settings
from app.services.embedding_model import get_embedding_model

"""
Retriever service for finding similar chunks based on a question.
"""
model = get_embedding_model()


def retrieve_chunks(question: str, collection, request_id: str) -> list[str]:
    """Embed a question and find its top-k closest chunks in Chroma."""
    q_embedding = model.encode([question]).tolist()[0]
    result = collection.query(
        query_embeddings=[q_embedding],
        n_results=settings.top_k,
        where={"request_id": request_id},
    )
    documents = result["documents"]
    return documents[0] if documents and documents[0] else []
