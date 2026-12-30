import Image from "next/image";
import { redirect } from "next/navigation";
import geekgayLogo from "@/public/geekwaylogo.png";
import Profile from "@/components/ui/profile";
import { auth0 } from "@/lib/auth0";

export default async function Home() {
  const session = await auth0.getSession();

  if (session?.user) {
    redirect("/dashboard/plays");
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-start gap-8 p-8 pt-16 text-center md:p-12 md:pt-12">
      <Image
        src={geekgayLogo}
        width={500}
        height={436}
        alt="Geekway to the West Logo"
        className="h-auto w-full max-w-[500px]"
      ></Image>

      <h1>The official Geekway Convention App</h1>

      <Profile />

      <h1>Enter your Play and Win plays and view the game library status at Geekway.</h1>
      <h2>For support, email <a href="mailto:support@geekway.com" className="underline">support@geekway.com</a>.</h2>
    </main>
  );
}
