import {ProductPage,meta} from "@/components/marketing/Showcase"
import {business as products} from "@/lib/marketing/products"
import {notFound} from "next/navigation"

export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const dynamicParams=false
export function generateStaticParams(){return products.map(p=>({product:p.slug}))}
type Props={params:Promise<{product:string}>}
async function lookup({params}:Props){
 const {product}=await params
 return products.find(p=>p.slug===product)??notFound()
}
export async function generateMetadata(props:Props){
 const p=await lookup(props)
 return meta(p.name+" | Raviion Business",p.intro,"/business-solutions/"+p.slug,p.slug==="esim"?"travel":p.slug==="education"?"student":"shop")
}
export default async function Page(props:Props){
 return <ProductPage b={true} p={await lookup(props)}/>
}
