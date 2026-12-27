import {notFound} from "next/navigation";
import Books from "./Books";
import "./books.css";

export default function Page(){
  if(process.env.BUSINESS_BOOKS!=="true")notFound();
  return <Books/>;
}
