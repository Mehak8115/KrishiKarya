from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import declarative_base
from sqlalchemy import text
from .config import get_settings

settings = get_settings()

engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    pool_pre_ping=True,
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

Base = declarative_base()


async def get_db():
    """FastAPI dependency — yields an async DB session."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def create_tables():
    """Create all tables on startup."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Migrations for columns added after initial schema
        await conn.execute(text(
            "ALTER TABLE farmers ADD COLUMN IF NOT EXISTS user_id UUID "
            "REFERENCES users(id) ON DELETE SET NULL"
        ))
        await conn.execute(text(
            "ALTER TABLE farmers ADD COLUMN IF NOT EXISTS latitude FLOAT"
        ))
        await conn.execute(text(
            "ALTER TABLE farmers ADD COLUMN IF NOT EXISTS longitude FLOAT"
        ))
        await conn.execute(text(
            "ALTER TABLE produce ADD COLUMN IF NOT EXISTS owner_user_id UUID "
            "REFERENCES users(id) ON DELETE CASCADE"
        ))
        await conn.execute(text(
            "CREATE INDEX IF NOT EXISTS idx_produce_owner_user_id ON produce(owner_user_id)"
        ))
        await conn.execute(text(
            "UPDATE produce AS p SET owner_user_id = f.user_id "
            "FROM farmers AS f WHERE p.farmer_id = f.id AND p.owner_user_id IS NULL "
            "AND f.user_id IS NOT NULL"
        ))
