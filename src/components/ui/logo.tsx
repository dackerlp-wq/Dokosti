type Variant = "barevne" | "negativ" | "jednobarevne" | "bez-podtitulu" | "bez-podtitulu-negativ" | "napis" | "napis-negativ" | "znak" | "znak-negativ";
export function Logo({variant,width,className=""}: {variant:Variant;width:number;className?:string;priority?:boolean}) {
 const negative=variant.includes("negativ");
 const symbol=variant.startsWith("znak");
 return <span role="img" aria-label="Dokosti" style={{width,maxWidth:"100%",color:negative?"#fff1d9":"#422617"}} className={`inline-flex shrink-0 flex-col items-center justify-center font-display leading-none ${className}`}>
 {symbol ? <svg viewBox="0 0 80 80" width="100%" aria-hidden="true"><circle cx="40" cy="40" r="38" fill="#f28a00"/><g fill="#422617"><ellipse cx="24" cy="29" rx="6" ry="9" transform="rotate(-30 24 29)"/><ellipse cx="37" cy="20" rx="6" ry="9"/><ellipse cx="51" cy="22" rx="6" ry="9"/><ellipse cx="61" cy="34" rx="6" ry="9" transform="rotate(30 61 34)"/><path d="M22 52Q40 19 58 52Q65 70 40 62Q15 70 22 52"/></g></svg> : <><span style={{fontSize:width*0.31,letterSpacing:"-0.065em"}} className="font-extrabold">dokosti<span style={{color:"#8fae39"}}>•</span></span>{!variant.startsWith("napis")&&!variant.includes("bez-podtitulu")&&<span className="mt-1 rounded-full bg-brick px-3 py-1 text-[10px] font-bold tracking-widest text-ink">BARF & DOBROTY</span>}</>}
 </span>;
}
