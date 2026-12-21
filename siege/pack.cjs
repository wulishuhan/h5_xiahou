const fs=require('node:fs')
const html=fs.readFileSync('index.html','utf8')
const js=fs.readFileSync('play.js','utf8').replace(/<\/script/gi,'<\\/script')
fs.writeFileSync('烬夜关.html',html.replace('<script defer src="play.js"></script>','').replace('</body>',()=>'<script>'+js+'</script></body>'))
