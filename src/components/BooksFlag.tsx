"use client";
import {createContext,useContext,type ReactNode} from "react";
const Flag=createContext(false);
const Assisted=createContext(false);
export function useAssisted(){return useContext(Assisted);}
export function BooksFlag({enabled,assisted=false,children}:{enabled:boolean;assisted?:boolean;children:ReactNode}){
  return <Flag.Provider value={enabled}><Assisted.Provider value={enabled&&assisted}>{children}</Assisted.Provider></Flag.Provider>;
}
export function useBooks(){return useContext(Flag);}
