import { AppBar } from "@/app/components/AppBar";
import { BUILD_INFO, gitShaShort } from "@/lib/build-info";
import { parseEnvironmentName } from "@/lib/config";

export default function UiLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const environmentName = parseEnvironmentName(process.env.MOCK_ENVIRONMENT_NAME);
  return (
    <>
      <AppBar version={BUILD_INFO.version} commit={gitShaShort} environmentName={environmentName} />
      <div className="mx-auto w-full max-w-page px-space-6 py-space-8 has-[>[data-wide-page]]:max-w-[1920px]">
        {children}
      </div>
    </>
  );
}
