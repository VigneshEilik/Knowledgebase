from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field

Visibility = Literal["private", "workspace"]
Role = Literal["owner", "admin", "member"]


class WorkspaceOut(BaseModel):
    id: str
    name: str
    role: Role
    member_count: int = 1


class MeOut(BaseModel):
    id: str
    email: str
    workspaces: list[WorkspaceOut]
    is_platform_admin: bool = False


class WorkspaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)


class WorkspaceUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=80)


class MemberOut(BaseModel):
    user_id: str
    email: str
    role: Role
    joined_at: datetime


class InviteOut(BaseModel):
    id: str
    email: str
    role: Literal["admin", "member"]
    created_at: datetime


class MembersOut(BaseModel):
    members: list[MemberOut]
    invites: list[InviteOut]


class InviteCreate(BaseModel):
    email: EmailStr
    role: Literal["admin", "member"] = "member"


class RoleUpdate(BaseModel):
    role: Literal["admin", "member"]


class DocumentOut(BaseModel):
    id: str
    filename: str
    file_type: str
    visibility: Visibility
    status: Literal["processing", "ready", "failed"]
    error: str | None = None
    chunk_count: int
    size_bytes: int
    created_at: datetime
    uploader_email: str | None = None
    is_owner: bool


class Source(BaseModel):
    n: int
    document_id: str
    filename: str
    location: str
    snippet: str
    score: float


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)
    conversation_id: str | None = None


class ConversationOut(BaseModel):
    id: str
    title: str
    updated_at: datetime


class ConversationUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=120)


class MessageOut(BaseModel):
    id: int
    role: Literal["user", "assistant"]
    content: str
    sources: list[Source] = []
    created_at: datetime


class ConversationDetail(BaseModel):
    conversation: ConversationOut
    messages: list[MessageOut]
