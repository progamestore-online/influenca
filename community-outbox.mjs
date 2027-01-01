export function queueCommunityPost(db,post,payload,due) {
  db.prepare('INSERT INTO community_publications VALUES (?)').run(post);
  db.prepare("INSERT INTO community_outbox VALUES (?,'publish',?,?,0)").run(post,JSON.stringify(payload),due);
}

export function queueCommunityRemoval(db,post,due) {
  if (!db.prepare('SELECT 1 FROM community_publications WHERE post=?').get(post)) return;
  db.prepare('DELETE FROM community_publications WHERE post=?').run(post);
  db.prepare('UPDATE posts SET thumbnail=NULL WHERE id=?').run(post);
  db.prepare(`INSERT INTO community_outbox VALUES (?,'remove',NULL,?,0)
    ON CONFLICT(post) DO UPDATE SET operation='remove',payload=NULL,due=excluded.due,attempts=0`).run(post,due);
}

export function nextCommunityDelivery(db) {
  return db.prepare('SELECT MIN(due) AS due FROM community_outbox').get().due;
}

export async function flushCommunity(db,service,now=Date.now) {
  const entries=db.prepare('SELECT * FROM community_outbox WHERE due<=? ORDER BY due,post LIMIT 12').all(now());
  for (const {post,operation,payload,attempts} of entries) {
    let result;
    try {
      result=operation==='publish'?await service.publish(JSON.parse(payload)):await service.remove(post);
    } catch {
      result={ok:false,retry:true};
    }
    // A delete can replace a publish while the remote call is in flight.
    if(result?.ok||result?.retry===false)db.prepare('DELETE FROM community_outbox WHERE post=? AND operation=?').run(post,operation);
    else {
      const delay=Math.min(300000,2000*2**Math.min(8,attempts));
      db.prepare('UPDATE community_outbox SET due=?,attempts=attempts+1 WHERE post=? AND operation=?').run(now()+delay,post,operation);
    }
  }
}
