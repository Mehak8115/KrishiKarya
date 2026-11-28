"""Create admin account directly in the database."""
import asyncio, bcrypt
import asyncpg

async def main():
    conn = await asyncpg.connect('postgresql://postgres:Post123@localhost:5432/krishikarya')
    
    # Hash password
    hashed = bcrypt.hashpw(b'Admin1234!', bcrypt.gensalt(12)).decode()
    
    # Check if admin exists
    existing = await conn.fetchrow("SELECT id, email FROM users WHERE email = 'admin@krishikarya.dev'")
    if existing:
        # Update password
        await conn.execute(
            "UPDATE users SET hashed_password=$1, is_active=true WHERE email='admin@krishikarya.dev'",
            hashed
        )
        print(f"Admin password reset: admin@krishikarya.dev")
    else:
        import uuid
        uid = str(uuid.uuid4())
        await conn.execute(
            """INSERT INTO users (id, email, hashed_password, full_name, role, is_active)
               VALUES ($1, $2, $3, $4, 'admin', true)""",
            uid, 'admin@krishikarya.dev', hashed, 'Platform Admin'
        )
        print(f"Admin created: admin@krishikarya.dev")
    
    # Also create a second admin
    existing2 = await conn.fetchrow("SELECT id FROM users WHERE email = 'admin2@krishikarya.dev'")
    if not existing2:
        import uuid
        uid2 = str(uuid.uuid4())
        await conn.execute(
            """INSERT INTO users (id, email, hashed_password, full_name, role, is_active)
               VALUES ($1, $2, $3, $4, 'admin', true)""",
            uid2, 'admin2@krishikarya.dev', hashed, 'Admin User'
        )
        print("Admin2 created: admin2@krishikarya.dev")

    # Show all users
    rows = await conn.fetch("SELECT email, role, is_active FROM users ORDER BY role, email")
    print(f"\nAll users ({len(rows)}):")
    for r in rows:
        print(f"  [{r['role']:10}] {r['email']}  active={r['is_active']}")
    
    await conn.close()

asyncio.run(main())
