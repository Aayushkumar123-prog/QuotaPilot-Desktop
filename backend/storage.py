import hashlib
import json
import secrets
import sqlite3
import time
from contextlib import closing
from pathlib import Path


class Store:
    def __init__(self, path, mode):
        self.path, self.mode = path, mode
        with closing(sqlite3.connect(path)) as db:
            version = db.execute("pragma user_version").fetchone()[0]
            for file in sorted(Path(__file__).with_name("migrations").glob("*.sql")):
                if int(file.stem) > version:
                    db.executescript("BEGIN;" + file.read_text() + "COMMIT;")

    def query(self, sql, *args):
        with closing(sqlite3.connect(self.path)) as db, db:
            return db.execute(sql, (self.mode, *args)).fetchall()

    def settings(self, values=None):
        if values is not None:
            self.query("replace into settings values(?,?)", json.dumps(values))
        return next(
            (
                json.loads(row[0])
                for row in self.query("select data from settings where mode=?")
            ),
            {},
        )

    def record(self, row):
        self.query(
            "insert into traces(mode,id,created,data) values(?,?,?,?)",
            row["id"],
            row["created"],
            json.dumps(row),
        )

    def history(self, limit, offset):
        return [
            json.loads(row[0])
            for row in self.query(
                "select data from traces where mode=? order by created desc,rowid desc limit ? offset ?",
                limit,
                offset,
            )
        ]

    def keys(self):
        return [
            {"id": k, "created": c}
            for k, c in self.query(
                "select id,created from access_keys where mode=? order by created desc"
            )
        ]

    def issue(self):
        key = "qp_" + secrets.token_urlsafe(32)
        self.query(
            "insert into access_keys(mode,id,digest,created) values(?,?,?,?)",
            key[:11],
            self.digest(key),
            int(time.time()),
        )
        return key

    @staticmethod
    def digest(key):
        return hashlib.sha256(key.encode()).hexdigest()

    def valid(self, key):
        return bool(
            self.query(
                "select 1 from access_keys where mode=? and digest=?", self.digest(key)
            )
        )

    def revoke(self, k):
        self.query("delete from access_keys where mode=? and id=?", k)
