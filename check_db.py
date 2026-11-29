import asyncpg, asyncio

async def test():
    try:
        conn = await asyncpg.connect('postgresql://postgres:Post123@localhost:5432/krishikarya')
        print('DB OK — PostgreSQL connected to krishikarya')
        await conn.close()
    except Exception as e:
        print(f'DB ERROR: {e}')

asyncio.run(test())
