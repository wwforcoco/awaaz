import { createPillarRoute } from "@/lib/routes";

const route = createPillarRoute("speech-to-text");

export const metadata = route.metadata;
export default route.Page;
