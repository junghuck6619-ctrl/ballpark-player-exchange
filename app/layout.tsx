import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Ballpark — 야구선수 가상 투자 리그", description: "경기 기록과 시장 수급으로 저평가 선수를 먼저 발견하는 스포츠 투자 시뮬레이션" };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="ko"><body>{children}</body></html> }
