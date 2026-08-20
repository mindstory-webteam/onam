import Image from "next/image";
import OnamHeroBanner from "./component/Onamherobanner";
import OnamProgramme from "./component/OnamProgramme";

export default function Home() {
  return (
    <div>
        <OnamProgramme/>
      <OnamHeroBanner/>
    

    </div>
  );
}
