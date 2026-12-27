"use client";
import {createContext,useContext,type ReactNode} from "react";
const Flag=createContext(false);
export function BooksFlag({enabled,children}:{enabled:boolean;children:ReactNode}){
  return <Flag.Provider value={enabled}>{children}</Flag.Provider>;
}
export function useBooks(){return useContext(Flag);}
