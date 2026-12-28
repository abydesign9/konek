import "./print.css";
import {notFound} from "next/navigation";
import ResponseForm from "./ResponseForm";
export const dynamic="force-dynamic";
export const metadata={title:{absolute:"Invoice · Konek Business"},robots:{index:false,follow:false}};
export default function Page(){
 if(process.env.BUSINESS_BOOKS!=="true")notFound();
 return <ResponseForm/>;
}
