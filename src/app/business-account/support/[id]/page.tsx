import {redirect} from "next/navigation";
export default async function Ticket({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 redirect("/business/support?ticket="+encodeURIComponent(id));
}
