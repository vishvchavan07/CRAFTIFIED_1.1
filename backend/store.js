'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const dir = process.env.KALAA_DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(dir, {recursive:true});
const db = new DatabaseSync(path.join(dir, 'kalaakart.sqlite'));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS records(kind TEXT, id TEXT, value TEXT NOT NULL, PRIMARY KEY(kind,id));
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, account TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY, mime TEXT, private INTEGER, bytes BLOB);`);
const read = db.prepare('SELECT value FROM records WHERE kind=? AND id=?');
const list = db.prepare('SELECT value FROM records WHERE kind=? ORDER BY rowid');
const save = db.prepare('INSERT INTO records VALUES(?,?,?) ON CONFLICT(kind,id) DO UPDATE SET value=excluded.value');
const remove = db.prepare('DELETE FROM records WHERE kind=? AND id=?');
function get(kind,id) { const row=read.get(kind,id); return row && JSON.parse(row.value); }
function all(kind) { return list.all(kind).map(row=>JSON.parse(row.value)); }
function put(kind,id,value) { save.run(kind,id,JSON.stringify(value)); return value; }
function del(kind,id) { return remove.run(kind,id).changes>0; }
function atomic(action) {
  db.exec('BEGIN IMMEDIATE');
  try { const result=action(); db.exec('COMMIT'); return result; }
  catch(error) { db.exec('ROLLBACK'); throw error; }
}
function fail(message,status=400) { throw Object.assign(new Error(message),{status}); }
function media(input,privateFile=false) {
  if(typeof input!=='string') fail('Choose an image to upload.');
  if(!privateFile && /^\/media\/[a-f0-9-]+$/.test(input) && db.prepare('SELECT id FROM media WHERE id=? AND private=0').get(input.slice(7))) return input;
  const m=input.match(/^data:(image\/(?:png|jpeg|webp|gif)|application\/pdf);base64,([a-zA-Z0-9+/=]+)$/);
  if(!m || (!privateFile && m[1]==='application/pdf')) fail('Use a PNG, JPEG, WebP or GIF image, or a PDF for your ID.');
  const bytes=Buffer.from(m[2],'base64');
  if(!bytes.length || bytes.length > (privateFile?5:10)*1024*1024) fail('File exceeds the upload limit.');
  const id=crypto.randomUUID(); db.prepare('INSERT INTO media VALUES(?,?,?,?)').run(id,m[1],Number(privateFile),bytes);
  return '/media/'+id;
}
module.exports={db,get,all,put,del,atomic,fail,media};
