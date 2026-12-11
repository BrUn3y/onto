from collections.abc import Callable
from typing import Annotated, Literal, Protocol, TypeVar

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StringConstraints, field_validator, model_validator

BriefText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=480)]


class Brief(BaseModel):
    model_config = ConfigDict(extra="forbid")

    scope: BriefText
    location: BriefText
    timing: BriefText
    budget: BriefText


class Turn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Literal["user", "assistant"]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=600)]


class DraftRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    turns: Annotated[list[Turn], Field(min_length=1, max_length=15)]

    @model_validator(mode="after")
    def check_order(self):
        if len(self.turns) % 2 != 1 or any(
            turn.role != ("assistant" if index % 2 else "user") for index, turn in enumerate(self.turns)
        ):
            raise ValueError("Turns must alternate and the latest turn must be from the user.")
        return self


class DraftReply(BaseModel):
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=600)]
    brief: Brief | None


class ApprovedBrief(BaseModel):
    model_config = ConfigDict(extra="forbid")

    approved: StrictBool
    brief: Brief

    @field_validator("approved")
    @classmethod
    def approved_is_required(cls, approved: bool):
        if not approved:
            raise ValueError("Saving needs explicit approval.")
        return approved


class BriefAgentError(Exception):
    """The model call or its output could not be used."""


Saved = TypeVar("Saved")


class BriefAgent(Protocol):
    async def draft(self, request: DraftRequest) -> DraftReply: ...

    async def save(self, persist_approved_brief: Callable[[], Saved]) -> Saved: ...