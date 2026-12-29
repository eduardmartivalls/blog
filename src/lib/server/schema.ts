import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const webmentions = sqliteTable(
  'webmentions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    source: text('source').notNull(),
    target: text('target').notNull(),
    authorName: text('author_name'),
    authorUrl: text('author_url'),
    authorPhoto: text('author_photo'),
    content: text('content'),
    editedContent: text('edited_content'),
    mentionType: text('mention_type').default('mention'),
    status: text('status').default('pending'),
    revision: integer('revision').notNull().default(1),
    receivedAt: integer('received_at', { mode: 'timestamp' }).notNull()
  },
  (t) => [uniqueIndex('wm_source_target').on(t.source, t.target)]
);

