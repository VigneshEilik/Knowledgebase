from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile, status

from app.config import get_settings
from app.ingestion.parsers import SUPPORTED_EXTENSIONS, UnsupportedFileError, get_extension
from app.ingestion.pipeline import process_document, validate_file
from app.models.schemas import DocumentOut
from app.ratelimit import check_rate
from app.repositories import documents as doc_repo
from app.workspace import WorkspaceCtx, get_ctx

router = APIRouter(prefix="/documents", tags=["documents"])


@router.post("", response_model=DocumentOut, status_code=status.HTTP_202_ACCEPTED)
def upload_document(
    background: BackgroundTasks,
    file: UploadFile = File(...),
    visibility: str = Form("private"),
    ctx: WorkspaceCtx = Depends(get_ctx),
):
    """Validates and accepts the file, then indexes it in the background.
    The document is returned with status 'processing'; poll GET /documents for 'ready'."""
    settings = get_settings()
    check_rate(f"upload:{ctx.user.id}", settings.upload_rate_per_minute)

    filename = (file.filename or "").strip().replace("\\", "/").split("/")[-1]
    ext = get_extension(filename)
    if not filename or ext not in SUPPORTED_EXTENSIONS:
        raise HTTPException(400, f"Unsupported file type. Use: {', '.join(sorted(SUPPORTED_EXTENSIONS))}")
    if visibility not in ("private", "workspace"):
        raise HTTPException(400, "visibility must be 'private' or 'workspace'")
    if visibility == "workspace" and not ctx.is_admin:
        raise HTTPException(403, "Only workspace admins can share documents with the whole workspace")

    max_bytes = settings.max_upload_mb * 1024 * 1024
    data = file.file.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise HTTPException(413, f"File is larger than {settings.max_upload_mb} MB")
    if not data:
        raise HTTPException(400, "File is empty")
    try:
        validate_file(filename, data)
    except UnsupportedFileError as exc:
        raise HTTPException(400, str(exc)) from exc

    doc = doc_repo.create_document(ctx, filename, ext.lstrip("."), visibility, len(data))
    background.add_task(process_document, doc["id"], filename, data)
    return doc


@router.get("", response_model=list[DocumentOut])
def list_documents(ctx: WorkspaceCtx = Depends(get_ctx)):
    return doc_repo.list_documents(ctx)


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(document_id: str, ctx: WorkspaceCtx = Depends(get_ctx)):
    if not doc_repo.delete_document(ctx, document_id):
        raise HTTPException(404, "Document not found or you are not allowed to delete it")
