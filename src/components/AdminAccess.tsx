"use client";
import {createContext,useContext,type ReactNode} from "react";
import {type Access,visibleAdminPage} from "@/lib/admin/navigation";
export {visibleAdminPage};
const access=createContext<Access>({role:"",grants:[],registration:false});
export function AdminAccess({value,children}:{value:Access;children:ReactNode}){
 return <access.Provider value={value}>{children}</access.Provider>;
}
export function useAdminAccess(){return useContext(access);}
export function AdminTab({href,children}:{href:string;children:ReactNode}){
 const scope=useAdminAccess();
 return visibleAdminPage(href,scope)?<>{children}</>:null;
}
