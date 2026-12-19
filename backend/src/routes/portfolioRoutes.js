import express from 'express';
import cors from 'cors';
import pool from '../config/db.js';
import {env} from '../config/env.js';

const router = express.Router();
const origin = 'https://tetianakotolup.com';
router.use(cors({origin,methods:['GET','POST'],allowedHeaders:['Content-Type']}));
router.use((req,res,next)=>{
  res.set('Cache-Control','no-store');
  if(req.get('Origin')!==origin) return res.sendStatus(403);
  next();
});
router.use(express.json({limit:'12kb'}));

// Configure only a verified private account, never accept an owner from the browser.
async function owner(db){
  const id=process.env.PORTFOLIO_OWNER_ID;
  if(!id || !env.telegramBotToken || !/^[1-9]\d+$/.test(env.telegramChatId||'')) return;
  const r=await db.query('SELECT id FROM users WHERE id=$1',[id]);
  return r.rows[0]?.id;
}

router.get('/',async(req,res)=>{
  try { res.json({ready:Boolean(await owner(pool))}); }
  catch {res.sendStatus(503);}
});

function validate(body){
  if(!body || body.website || body.consent!==true) return;
  const {lang,name,email,message,requestId}=body;
  if(!['en','uk','ru','cs'].includes(lang) ||
    ![name,email,message,requestId].every(v=>typeof v==='string' && !v.includes('\0')) ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(requestId) ||
    !name.trim() || name.length>80 || /[\r\n]/.test(name) ||
    email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    message.trim().length<10 || message.length>1200) return;
  return {lang,name:name.trim(),email:email.toLowerCase(),message:message.trim(),requestId};
}

router.post('/',async(req,res)=>{
  const lead=validate(req.body);
  if(!lead) return res.sendStatus(400);
  const {lang,name,email,message,requestId}=lead;
  let db,created=false;
  try {
    db=await pool.connect();
    await db.query('BEGIN');
    const user=await owner(db);
    if(!user) throw Error('unconfigured');
    await db.query("SELECT pg_advisory_xact_lock(hashtext('portfolio-intake'))");
    const marker='[Portfolio '+requestId+']';
    const stats=await db.query(`SELECT
      count(*) FILTER(WHERE notes LIKE $2) AS duplicate,
      count(*) FILTER(WHERE created_at>now()-interval '10 minutes') AS recent,
      count(*) FILTER(WHERE lower(email)=$3 AND created_at>now()-interval '10 minutes') AS sender
      FROM clients WHERE user_id=$1 AND notes LIKE '[Portfolio %'`,[user,marker+'%',email]);
    const {duplicate,recent,sender}=stats.rows[0];
    if(!Number(duplicate)){
      if(Number(recent)>=20 || Number(sender)>=3){
        await db.query('ROLLBACK');
        return res.sendStatus(429);
      }
      await db.query(`INSERT INTO clients(user_id,full_name,email,phone,messenger,notes)
        VALUES($1,$2,$3,'','',$4)`,[user,name,email,marker+' '+lang+'\n'+message]);
      created=true;
    }
    await db.query('COMMIT');
  } catch {
    if(db) await db.query('ROLLBACK').catch(()=>{});
    return res.sendStatus(503);
  } finally { db?.release(); }
  res.json({saved:true,requestId,created});
  if(!created) return;
  for(let i=0;i<2;i++){
    try {
      const response=await fetch('https://api.telegram.org/bot'+env.telegramBotToken+'/sendMessage',{
        method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(6000),
        body:JSON.stringify({chat_id:env.telegramChatId,text:'Нова заявка з портфоліо · '+lang.toUpperCase()+' · #'+requestId.slice(0,8)+'\nhttps://ai-crm-sage.vercel.app'})
      });
      if(response.ok && (await response.json()).ok) return;
    } catch {}
    if(!i) await new Promise(resolve=>setTimeout(resolve,2000));
  }
  console.warn('Portfolio Telegram delivery unconfirmed',requestId);
});
export default router;
