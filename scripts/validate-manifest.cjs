const m=require(process.cwd()+'/node_modules/.pnpm/@forge+manifest@13.9.1_typescript@5.9.3/node_modules/@forge/manifest');
(async()=>{
  const r = await m.validate(false, {filePath: process.argv[2]}).catch(e=>({success:false, errors:[{message:'THREW '+e.message}]}));
  console.log(r.success, (r.errors||[]).map(e=>`${e.level||''} ${e.message} ${e.reference||''} line ${e.line??''}`).join('\n'));
})();
