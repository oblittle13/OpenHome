import psycopg2
import os
os.environ['PGPASSWORD'] = 'stratus'
try:
    conn = psycopg2.connect(host='localhost', port=5432, dbname='postgres', user='stratus')
    conn.set_session(autocommit=True)
    print('Connected!')
    cur = conn.cursor()
    cur.execute('SELECT current_user')
    print('User:', cur.fetchone())
    cur.execute("SELECT datname FROM pg_database WHERE datname='openhome'")
    exists = cur.fetchone()
    print('openhome db exists:', bool(exists))
    if not exists:
        cur.execute('CREATE DATABASE openhome')
        conn.commit()
        print('Created openhome database!')
    conn.close()
    print('SUCCESS!')
except Exception as e:
    print(f'Error: {e}')