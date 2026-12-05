import { createClusterRoute } from "@/lib/routes";

const route = createClusterRoute("translation-api");

export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
