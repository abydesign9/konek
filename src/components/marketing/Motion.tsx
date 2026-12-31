"use client"
import {useEffect,useRef} from "react"
import {mountReels} from "./reels"

export function Motion({children}:{children:React.ReactNode}){
 const root=useRef<HTMLDivElement>(null)
 useEffect(()=>mountReels(root.current),[])
 return <div ref={root}>{children}</div>
}
