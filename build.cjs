const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const src = file => fs.readFileSync(path.join(root,'src',file),'utf8').trim();
let html = src('index.html');
for (const [token, source] of Object.entries({APP_STYLE:'style.css',APP_CORE:'core.js',APP_UI:'app.js'})) {
  html = html.replace('/* '+token+' */', () => '\n'+src(source)+'\n');
}
fs.mkdirSync(path.join(root,'dist'),{recursive:true});
fs.writeFileSync(path.join(root,'dist','Frameplumb.html'),html+'\n');
