from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        protected_namespaces=("settings_",),
    )

    openai_api_key: str
    tavily_api_key: str
    database_url: str = "sqlite+aiosqlite:///./research_copilot.db"
    model_name: str = "gpt-4o"
    max_revisions: int = 2


settings = Settings()
