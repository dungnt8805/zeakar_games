-- Petit Planet: redemption codes (admin-curated, player votes, bot-found candidates) and player-shared
-- Greenmarket / Glenn's Goods listings that expire at each server's daily reset.
CREATE TABLE pp_codes (
	code TEXT PRIMARY KEY,
	rewards TEXT NOT NULL DEFAULT '[]', -- JSON [{ item, qty }]; item keys come from src/data/petit-planet/market.json
	ends_at INTEGER,                    -- epoch ms; NULL when no end date is announced
	ends_label TEXT,                    -- the end date as announced, e.g. "24 Feb 2027, 23:59 (UTC+8)"
	status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('active', 'expired', 'pending', 'rejected')),
	source TEXT NOT NULL DEFAULT 'admin', -- admin | import | player | a source URL
	note TEXT,
	added_at INTEGER NOT NULL,
	updated_at INTEGER NOT NULL,
	works INTEGER NOT NULL DEFAULT 0,
	broken INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX pp_codes_status ON pp_codes(status, added_at);

-- One vote per code and hashed visitor.
CREATE TABLE pp_code_votes (
	code TEXT NOT NULL REFERENCES pp_codes(code) ON DELETE CASCADE ON UPDATE CASCADE,
	voter_hash TEXT NOT NULL,
	vote TEXT NOT NULL CHECK (vote IN ('works', 'broken')),
	created_at INTEGER NOT NULL,
	PRIMARY KEY (code, voter_hash)
);

-- Pages the code bot reads on its cron run.
CREATE TABLE pp_code_sources (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	url TEXT NOT NULL UNIQUE,
	label TEXT NOT NULL DEFAULT '',
	enabled INTEGER NOT NULL DEFAULT 1,
	last_checked_at INTEGER,
	last_error TEXT
);

CREATE TABLE pp_planets (
	id TEXT PRIMARY KEY,
	server TEXT NOT NULL CHECK (server IN ('us', 'eu', 'asia', 'cht')),
	star_code TEXT NOT NULL,
	name TEXT NOT NULL DEFAULT '',
	owner_key_hash TEXT NOT NULL,
	submitter_hash TEXT NOT NULL,
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL,
	reports INTEGER NOT NULL DEFAULT 0,
	removed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX pp_planets_server ON pp_planets(server, expires_at);
CREATE INDEX pp_planets_submitter ON pp_planets(submitter_hash, created_at);

CREATE TABLE pp_planet_crops (
	planet_id TEXT NOT NULL REFERENCES pp_planets(id) ON DELETE CASCADE,
	crop TEXT NOT NULL,
	price INTEGER NOT NULL,
	PRIMARY KEY (planet_id, crop)
);

CREATE TABLE pp_planet_goods (
	planet_id TEXT NOT NULL REFERENCES pp_planets(id) ON DELETE CASCADE,
	item TEXT NOT NULL,
	price INTEGER NOT NULL,
	stock INTEGER,
	PRIMARY KEY (planet_id, item)
);
CREATE INDEX pp_planet_goods_item ON pp_planet_goods(item);

-- One report per planet and hashed visitor; a planet with 3 reports is hidden until an admin clears it.
CREATE TABLE pp_planet_reports (
	planet_id TEXT NOT NULL REFERENCES pp_planets(id) ON DELETE CASCADE,
	reporter_hash TEXT NOT NULL,
	created_at INTEGER NOT NULL,
	PRIMARY KEY (planet_id, reporter_hash)
);

-- Codes live on gameta.gg when this was imported (src/data/petit-planet/codes-seed.json).
INSERT INTO pp_codes (code, rewards, ends_at, ends_label, status, source, added_at, updated_at) VALUES
	('PTPL1204GA', '[{"item":"pp/90ff452566f283c8","qty":100},{"item":"pp/ec7c82ef9a0550d0","qty":10},{"item":"pp/367a5cbb439c6cc2","qty":8}]', NULL, NULL, 'active', 'import', 1796313600000, 1796313600000),
	('PTPL1204SMURFS', '[{"item":"pp/8af33d634e6d9016","qty":10},{"item":"pp/90ff452566f283c8","qty":100}]', 1803484740000, '24 Feb 2027, 23:59 (UTC+8)', 'active', 'import', 1796313599999, 1796313599999),
	('PTPL1204CHIITAN', '[{"item":"pp/a12199708ea19c22","qty":2},{"item":"pp/90ff452566f283c8","qty":100}]', NULL, NULL, 'active', 'import', 1796313599998, 1796313599998),
	('PTPL1204MUFFIN', '[{"item":"pp/90ff452566f283c8","qty":100},{"item":"pp/ec7c82ef9a0550d0","qty":10}]', NULL, NULL, 'active', 'import', 1796313599997, 1796313599997),
	('PTPL1204COZY', '[{"item":"pp/a12199708ea19c22","qty":3},{"item":"pp/581bd52b3fae244a","qty":60}]', 1803484740000, '24 Feb 2027, 23:59 (UTC+8)', 'active', 'import', 1796313599996, 1796313599996),
	('EB6BZW2FK4YV', '[{"item":"pp/a2f2af6b16465810","qty":1},{"item":"pp/581bd52b3fae244a","qty":60}]', 1803484740000, '24 Feb 2027, 23:59 (UTC+8)', 'active', 'import', 1796313599995, 1796313599995),
	('CUPTPL1204', '[{"item":"pp/a12199708ea19c22","qty":1},{"item":"pp/367a5cbb439c6cc2","qty":10},{"item":"pp/90ff452566f283c8","qty":100}]', 1803484740000, '24 Feb 2027, 23:59 (UTC+8)', 'active', 'import', 1796313599994, 1796313599994),
	('PTPL1204', '[{"item":"pp/925c17c91e6a646a","qty":10}]', 1798941600000, '3 Jan 2027, 10:00 (UTC+8)', 'active', 'import', 1796313599993, 1796313599993);

INSERT INTO pp_code_sources (url, label) VALUES ('https://gameta.gg/petit-planet/codes/', 'gameta.gg codes page');
