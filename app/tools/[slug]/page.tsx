import { createClusterRoute } from "@/lib/routes";

const route = createClusterRoute("tools");

export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
