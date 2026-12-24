import {accessErrorResponse,requireSameOrigin} from '../../../lib/auth/server';
import {privateJson,readJson} from '../../../lib/seller/http';
import {submitContact} from '../../../services/contact';

export async function POST(request:Request) {
  try {
    requireSameOrigin(request);
    return privateJson(await submitContact(await readJson(request)));
  } catch (error) {
    return accessErrorResponse(error);
  }
}
