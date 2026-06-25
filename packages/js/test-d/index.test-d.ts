import {
  Gid128,
  Gid128Generator,
  customAlphabet,
  customRandom,
  decodeTime,
  derive,
  encodeTime,
  factory,
  compare,
  fromBytes,
  fromBuffer,
  fromHex,
  fromSQLHex,
  fromUuidString,
  getSuffix,
  getType,
  gid,
  isPublicToken,
  isKeyedPublicToken,
  monotonicFactory,
  parse,
  parsePrefixed,
  publicDecode,
  publicDecodeWithKeyring,
  publicEncode,
  publicEncodeWithKeyId,
  toBuffer,
  toSQLHex,
  uuidCompat,
  withPrefix
} from "../src/index.js";

const id: Gid128 = gid();
const parsed: Gid128 = parse(id.toString());
const fromHexId: Gid128 = fromHex(id.toHex());
const fromBytesId: Gid128 = fromBytes(id.toBytes());
const text: string = id.toString();
const bytes: Uint8Array = id.toBytes();
const hex: string = id.toHex();
const uuidText: string = id.toUuidString();
const timestamp: number = id.timestampMs();
const ordering: number = compare(parsed, fromHexId);
const key = new Uint8Array(32);
const publicId: string = publicEncode(fromBytesId, key);
const decoded: Gid128 = publicDecode(publicId, key);
const keyedPublicId: string = publicEncodeWithKeyId(fromBytesId, { kid: "k1", key });
const keyedDecoded: Gid128 = publicDecodeWithKeyring(keyedPublicId, { k1: key });
const generated: Gid128 = new Gid128Generator().new();
const nextText: string = monotonicFactory()();
const nextFactoryText: string = factory()();
const timePrefix: string = encodeTime(100);
const timeValue: number = decodeTime(text);
const customText: string = customAlphabet("abc", 8)();
const customRandomText: string = customRandom("ab", 8, (length) => new Uint8Array(length))();
const prefixed: string = withPrefix("order", id);
const prefixedType: string = getType(prefixed);
const prefixedSuffix: string = getSuffix(prefixed);
const prefixedId: Gid128 = parsePrefixed(prefixed).id;
const buffer: Uint8Array = toBuffer(id);
const fromBufferId: Gid128 = fromBuffer(buffer);
const sqlHex: string = toSQLHex(id);
const fromSqlHexId: Gid128 = fromSQLHex(sqlHex);
const tokenLike: boolean = isPublicToken(publicId);
const keyedTokenLike: boolean = isKeyedPublicToken(keyedPublicId);
const nilText: string = uuidCompat.NIL;
const maxText: string = uuidCompat.MAX;
const textFromBytes: string = uuidCompat.stringify(bytes);
const parsedBytes: Uint8Array = uuidCompat.parseBytes(textFromBytes);
const isValid: boolean = uuidCompat.validate(textFromBytes);
const specVersion: number = uuidCompat.version(textFromBytes);
const fromUuid: Gid128 = fromUuidString("00112233-4455-6677-8899-aabbccddeeff");
const v1Text: string = uuidCompat.v1();
const v3Text: string = uuidCompat.v3("example.com", uuidCompat.DNS);
const v4Text: string = uuidCompat.v4();
const v5Text: string = uuidCompat.v5("example.com", uuidCompat.DNS);
const v6Text: string = uuidCompat.v6();
const v7Text: string = uuidCompat.v7();
const convertedV6: string = uuidCompat.v1ToV6(v7Text);
const convertedV1: string = uuidCompat.v6ToV1(v6Text);
const derived: Gid128 = derive("example.com", uuidCompat.DNS);

void text;
void bytes;
void hex;
void uuidText;
void timestamp;
void ordering;
void decoded;
void keyedDecoded;
void generated;
void nextText;
void nextFactoryText;
void timePrefix;
void timeValue;
void customText;
void customRandomText;
void prefixedType;
void prefixedSuffix;
void prefixedId;
void fromBufferId;
void fromSqlHexId;
void tokenLike;
void keyedTokenLike;
void nilText;
void maxText;
void parsedBytes;
void isValid;
void specVersion;
void fromUuid;
void v1Text;
void v3Text;
void v4Text;
void v5Text;
void convertedV6;
void convertedV1;
void derived;
