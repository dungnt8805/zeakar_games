-- Mirrored wiki pages (Petit Planet, GTA 6), uploaded by scripts/upload-wiki.mjs and rendered by worker/wiki.ts.
-- body is the page's <main> HTML, gzip-compressed and split into parts to stay under D1's 100 KB statement limit;
-- title, description and image are set on part 0 only.
CREATE TABLE pages (
	wiki TEXT NOT NULL,
	lang TEXT NOT NULL,
	path TEXT NOT NULL,
	part INTEGER NOT NULL DEFAULT 0,
	title TEXT,
	description TEXT,
	image TEXT,
	body BLOB NOT NULL,
	PRIMARY KEY (wiki, lang, path, part)
);
