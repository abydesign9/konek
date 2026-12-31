import {Directory,meta} from "@/components/marketing/Showcase"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("Raviion product guides","Explore wallets, receiving money, cards, bills, travel and education.","/personal","student")
export default function Page(){return <Directory kind="personal"/>}
