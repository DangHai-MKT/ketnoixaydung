import {sellerApi} from '../../../../../lib/seller/api';
import {privateJson,readJson} from '../../../../../lib/projects/http';
import {uuidInput} from '../../../../../lib/projects/validation';
import {projectReviewerRoles} from '../../../../../lib/projects/workflow';
import {reviewProgress} from '../../../../../services/project-progress';
export async function POST(request:Request,context:{params:Promise<{id:string}>}){return sellerApi(request,async actor=>privateJson(await reviewProgress(actor,uuidInput((await context.params).id),await readJson(request))),projectReviewerRoles);}
