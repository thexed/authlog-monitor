
'use strict';
const el=id=>document.getElementById(id);
const esc=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const show=html=>{el('result').innerHTML=html;};
const fail=error=>show('<p role="alert" class="error">'+esc(error.message)+'</p>');
function cards(items) {
  return '<div class="cards">'+items.map(([k,v])=>'<div><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong></div>').join('')+'</div>';
}
function table(headers,rows,empty) {
  if(!rows.length) return '<p>'+esc(empty)+'</p>';
  return '<div class="scroll"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+
    '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function csv(input,headers) {
  const list=[]; let row=[], value='', state='start';
  const text=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')+'\n';
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(state==='quoted'){
      if(ch==='"'&&text[i+1]==='"'){value+='"';i++;}
      else if(ch==='"') state='closed';
      else value+=ch;
      continue;
    }
    if(ch===','||ch==='\n'){
      row.push(value.trim());value='';state='start';
      if(ch==='\n'){if(row.some(Boolean)||row.length>1)list.push(row);row=[];}
    } else if(ch==='"'&&state==='start'){state='quoted';}
    else if(state==='closed'||ch==='"'){throw Error('Invalid CSV quoting.');}
    else {value+=ch;state='plain';}
  }
  if(state==='quoted') throw Error('Unclosed CSV field.');
  const header=list.shift();
  if(!header || JSON.stringify(header)!==JSON.stringify(headers))throw Error('Expected CSV columns: '+headers.join(', '));
  if(list.some(row=>row.length!==headers.length))throw Error('A CSV row has the wrong number of fields.');
  return list;
}
function loadText(file,input,run) {
  el(file).onchange=async()=>{
    const item=el(file).files[0];if(!item)return;
    try {el(input).value=await item.text();run();}
    catch(error){fail(error);}
  };
}
function utc(value) {
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value))return NaN;
  const time=Date.parse(value);
  return Number.isFinite(time)&&new Date(time).toISOString().replace('.000Z','Z')===value?time:NaN;
}

const sample = 'timestamp,user,source,outcome\n2025-06-12T10:00:00Z,alex,192.0.2.10,FAIL\n2025-06-12T10:01:00Z,alex,192.0.2.10,FAIL\n2025-06-12T10:02:00Z,alex,192.0.2.10,FAIL\n2025-06-12T10:03:00Z,alex,192.0.2.10,SUCCESS\n2025-06-12T10:04:00Z,sam,198.51.100.7,SUCCESS\n2025-06-12T10:10:00Z,lee,203.0.113.8,FAIL\n2025-06-12T10:11:00Z,lee,203.0.113.8,FAIL\n2025-06-12T10:12:00Z,lee,203.0.113.8,FAIL';
const windowMs=5*60000;
function detect(records) {
  const alerts=[], streams=new Map();
  for (const record of records) {
    const [stamp,user,source,outcome] = record, time=utc(stamp);
    if (!Number.isFinite(time)||!user||!source||!['FAIL','SUCCESS'].includes(outcome))
      throw Error('Invalid event: '+record.join(', '));
    const key=JSON.stringify([user,source]);
    if (!streams.has(key)) streams.set(key,[]);
    streams.get(key).push({record,time});
  }
  for (const events of streams.values()) {
    events.sort((a,b)=>a.time-b.time);
    let failures=[], head=0;
    for (const event of events) {
      while (head<failures.length && failures[head].time < event.time-windowMs) head++;
      if(event.record[3]==='FAIL') {
        failures.push(event);
        if(failures.length-head===3) alerts.push(['Repeated failures',failures.slice(head).map(e=>e.record)]);
      } else {
        if(failures.length-head>=3) alerts.push(['Success after failures',[...failures.slice(head),event].map(e=>e.record)]);
        failures=[]; head=0;
      }
    }
  }
  return alerts.sort((a,b)=>a[1].at(-1)[0].localeCompare(b[1].at(-1)[0]));
}
function run() {
  try {
    const records=csv(el('input').value,['timestamp','user','source','outcome']), alerts=detect(records);
    const counts=new Map();
    for (const [stamp] of records) { const time=stamp.slice(0,16); counts.set(time,(counts.get(time)||0)+1); }
    show(cards([['Events',records.length],['Failures',records.filter(r=>r[3]==='FAIL').length],['Alerts',alerts.length]]) +
      '<h2>Alerts and supporting events</h2>'+ (alerts.length ? alerts.map(([name,events])=>
        '<details><summary>'+esc(name+' · '+events[0][1]+' · '+events[0][2])+'</summary>'+
        table(['UTC time','User','Source','Outcome'],events,'')+'</details>').join('') : '<p>No matching patterns.</p>') +
      '<h2>Activity by UTC minute</h2>'+table(['UTC minute','Events'],[...counts].sort(([a],[b])=>a.localeCompare(b)),'No events.'));
  } catch(error) { fail(error); }
}
el('input').value=sample; loadText('file','input',run); el('run').onclick=run; run();
