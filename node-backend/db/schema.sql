-- make a db called wad-ba-db beforehand
CREATE TABLE IF NOT EXISTS public.users (
	id int4 GENERATED ALWAYS AS IDENTITY,
	full_name varchar NOT NULL,
    email varchar NOT NULL UNIQUE,
    password_hash varchar NOT NULL,
	CONSTRAINT users_pk PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.posts (
	id int4 GENERATED ALWAYS AS IDENTITY,
	author_id int4 NOT NULL,
	created_ts timestamptz NOT NULL DEFAULT now(),
	post_text varchar NOT NULL,
	likes int4 NOT NULL DEFAULT 0,
	CONSTRAINT posts_pk PRIMARY KEY (id),
	CONSTRAINT author_fk FOREIGN KEY (author_id) REFERENCES public.users (id)
);

CREATE INDEX IF NOT EXISTS posts_author_idx ON public.posts (author_id);
