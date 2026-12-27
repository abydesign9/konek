// Each preview upload uses an inert, server-made fixture. No user input is
// interpolated into the PDF. Live documents never enter the shared test store.
export function sampleProof(){
 const stream="BT /F 20 Tf 52 700 Td (Konek Business - sample document) Tj 0 -42 Td /F 13 Tf (Test only. No filing or identity verification.) Tj ET";
 const objects=[
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F 4 0 R >> >> /Contents 5 0 R >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  "<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream"
 ];
 let file="%PDF-1.4\n",entries="0000000000 65535 f \n";
 objects.forEach((object,i)=>{
   entries+=String(file.length).padStart(10,"0")+" 00000 n \n";
   file+=(i+1)+" 0 obj\n"+object+"\nendobj\n";
 });
 const offset=file.length;
 file+="xref\n0 6\n"+entries+"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+offset+"\n%%EOF\n";
 return Buffer.from(file,"ascii");
}
