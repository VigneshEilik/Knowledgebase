from fastapi import APIRouter, Depends, HTTPException, status

from app.models.schemas import ConversationDetail, ConversationOut, ConversationUpdate
from app.repositories import conversations as conv_repo
from app.workspace import WorkspaceCtx, get_ctx

router = APIRouter(prefix="/conversations", tags=["conversations"])


@router.get("", response_model=list[ConversationOut])
def list_conversations(ctx: WorkspaceCtx = Depends(get_ctx)):
    return conv_repo.list_conversations(ctx)


@router.get("/{conversation_id}", response_model=ConversationDetail)
def get_conversation(conversation_id: str, ctx: WorkspaceCtx = Depends(get_ctx)):
    conv = conv_repo.get_conversation(ctx, conversation_id)
    if conv is None:
        raise HTTPException(404, "Conversation not found")
    return ConversationDetail(conversation=conv, messages=conv_repo.list_messages(conversation_id))


@router.patch("/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def rename_conversation(conversation_id: str, body: ConversationUpdate, ctx: WorkspaceCtx = Depends(get_ctx)):
    if not conv_repo.rename_conversation(ctx, conversation_id, body.title.strip()):
        raise HTTPException(404, "Conversation not found")


@router.delete("/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(conversation_id: str, ctx: WorkspaceCtx = Depends(get_ctx)):
    if not conv_repo.delete_conversation(ctx, conversation_id):
        raise HTTPException(404, "Conversation not found")
