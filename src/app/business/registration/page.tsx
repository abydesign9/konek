import {notFound} from "next/navigation";
import {BusinessShell} from "@/components/BusinessShell";
import Centre from "./Centre";
import "../books/books.css";
import "./centre.css";

export default function Page(){
 if(process.env.BUSINESS_BOOKS!=="true"||process.env.ASSISTED_REGISTRATION!=="true")notFound();
 return <BusinessShell businessName="Konek Business"><Centre staff={false}/></BusinessShell>;
}
