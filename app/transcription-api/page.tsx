import { createPillarRoute } from "@/lib/routes";

const route = createPillarRoute("transcription-api");

export const metadata = route.metadata;
export default route.Page;
