"""Input contracts for rejection analysis (unknown keys rejected)."""

from pydantic import BaseModel, ConfigDict, Field


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class TextAnalysisIn(Strict):
    text: str = Field(min_length=10, max_length=4000)
    scheme_id: str | None = Field(default=None, max_length=80)
