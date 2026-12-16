// ZIP sin compresión para empaquetar las partes de un libro Office Open XML.
function paqueteExcel(partes){
  const encoder=new TextEncoder(), archivos=[], directorio=[];
  const tabla=Uint32Array.from({length:256},(_,n)=>{
    for(let bit=0;bit<8;bit++)n=(n>>>1)^((n&1)?0xedb88320:0);
    return n;
  });
  let posicion=0,tamanoDirectorio=0;
  for(const [ruta,xml] of Object.entries(partes)){
    const nombre=encoder.encode(ruta),datos=encoder.encode(xml);
    let crc=0xffffffff;
    for(const b of datos)crc=tabla[(crc^b)&255]^(crc>>>8);
    const local=new Uint8Array(30+nombre.length),central=new Uint8Array(46+nombre.length);
    for(const [bytes,esCentral] of [[local,false],[central,true]]){
      const vista=new DataView(bytes.buffer),d=esCentral?2:0;
      vista.setUint32(0,esCentral?0x02014b50:0x04034b50,true);
      if(esCentral)vista.setUint16(4,20,true);
      vista.setUint16(4+d,20,true);
      vista.setUint16(12+d,33,true);
      vista.setUint32(14+d,~crc,true);
      vista.setUint32(18+d,datos.length,true);
      vista.setUint32(22+d,datos.length,true);
      vista.setUint16(26+d,nombre.length,true);
      if(esCentral)vista.setUint32(42,posicion,true);
      bytes.set(nombre,esCentral?46:30);
    }
    archivos.push(local,datos);directorio.push(central);
    posicion+=local.length+datos.length;tamanoDirectorio+=central.length;
  }
  const fin=new DataView(new ArrayBuffer(22));
  fin.setUint32(0,0x06054b50,true);
  fin.setUint16(8,directorio.length,true);fin.setUint16(10,directorio.length,true);
  fin.setUint32(12,tamanoDirectorio,true);fin.setUint32(16,posicion,true);
  return new Blob([...archivos,...directorio,fin.buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

function libroExcel(filas,tipo){
  const cab=filas[0],hoja={envios:'Envíos',fabricacion:'Fabricación',clientes:'Clientes'}[tipo];
  const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const paquete='http://schemas.openxmlformats.org/package/2006/relationships';
  const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const texto=v=>String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const numericas=new Set(['longitud_m','piezas','envios',...cab.slice(tipo==='envios'?6:cab.length)]);
  function celda(v,i,n){
    if(v==null || v==='')return '';
    const ref=String.fromCharCode(65+i)+(n+1);
    if(n && cab[i].startsWith('fecha_') && /^\d{4}-\d{2}-\d{2}$/.test(v)){
      const dia=Date.parse(v+'T00:00:00Z')/86400000+25569;
      if(Number.isFinite(dia))return '<c r="'+ref+'" s="1"><v>'+dia+'</v></c>';
    }
    if(n && numericas.has(cab[i]) && Number.isFinite(Number(v)))return '<c r="'+ref+'"><v>'+Number(v)+'</v></c>';
    return '<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+texto(v)+'</t></is></c>';
  }
  const rango='A1:'+String.fromCharCode(64+cab.length)+filas.length;
  const columnas=cab.map((c,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.max(c.length+3,['cliente','obra'].includes(c)?28:16)+'" customWidth="1"/>').join('');
  const datos=filas.map((fila,n)=>'<row r="'+(n+1)+'">'+fila.map((v,i)=>celda(v,i,n)).join('')+'</row>').join('');
  return paqueteExcel({
    '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+mime+'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="'+mime+'styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+mime+'worksheet+xml"/></Types>',
    '_rels/.rels':'<Relationships xmlns="'+paquete+'"><Relationship Id="r1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="'+hoja+'" sheetId="1" r:id="r1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+paquete+'"><Relationship Id="r1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml':'<styleSheet xmlns="'+ns+'"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" numFmtId="14" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
    'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+ns+'"><dimension ref="'+rango+'"/><cols>'+columnas+'</cols><sheetData>'+datos+'</sheetData><autoFilter ref="'+rango+'"/></worksheet>'
  });
}
