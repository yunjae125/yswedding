import {sqliteTable,text,integer,index} from 'drizzle-orm/sqlite-core';
export const messages=sqliteTable('messages',{
 id:text('id').primaryKey(),name:text('name').notNull(),message:text('message').notNull(),
 salt:text('salt').notNull(),hash:text('hash').notNull(),created:integer('created').notNull()
},table=>[index('messages_created').on(table.created)]);
// RSVP answers are private: only the couple reads them, through the admin key.
export const rsvps=sqliteTable('rsvps',{
 id:text('id').primaryKey(),attend:integer('attend').notNull(),side:text('side').notNull(),name:text('name').notNull(),
 phone:text('phone'),companions:integer('companions').notNull(),meal:integer('meal'),note:text('note'),
 created:integer('created').notNull(),updated:integer('updated').notNull()
},table=>[index('rsvps_created').on(table.created)]);
