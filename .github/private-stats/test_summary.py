import hashlib
import unittest
from unittest.mock import patch
import summary as s

DAY = str(s.datetime.now(s.MSK).date())
DATA = {k: 0 for k in s.FIELDS}
TOKEN = 'unit-test'


class SummaryTests(unittest.TestCase):
    def message(self, uid=123):
        return {'message': {'chat':{'id':uid,'type':'private'},'from':{'id':uid,'is_bot':False},
                            'date':110,'text':'/start test-key'}}

    def test_only_exact_private_link(self):
        digest=hashlib.sha256(b'test-key').hexdigest()
        self.assertEqual(s.match_update([self.message()],digest,100),123)
        for override in [{'date':90},{'chat':{'type':'channel','id':-100}},
                         {'text':'/start'},{'forward_origin':{}},{'from':{'is_bot':True,'id':123}},
                         {'from':{'is_bot':False,'id':456}}]:
            msg=self.message()
            msg['message'].update(override)
            with self.assertRaises(s.Stop):
                s.match_update([msg],digest,100)
        with self.assertRaises(s.Stop):
            s.match_update([self.message(),self.message(456)],digest,100)

    def test_empty_day_is_not_zero_visitors(self):
        self.assertIn('нет данных',s.message(DAY,DATA,False))
        self.assertNotIn(chr(8212),s.message(DAY,DATA,False))

    def test_only_counts(self):
        for d in [dict(DATA, fresh=5),dict(DATA, agency='sensitive'),dict(DATA, opens=-1),
                  dict(DATA, opens=True),dict(DATA,home='text')]:
            with self.assertRaises(s.Stop):
                s.validate(d)

    def test_seal(self):
        tag=s.binding(TOKEN,123)
        pub=s.keys(TOKEN)[0].hex()
        x=s.seal(pub,tag,DAY,DATA)
        self.assertNotEqual(x,s.seal(pub,tag,DAY,DATA))
        self.assertEqual((tag,DATA),s.unseal(TOKEN,x,DAY))
        for token,day in [(TOKEN,'yesterday'),('wrong',DAY)]:
            with self.assertRaises(s.Stop):
                s.unseal(token,x,day)

    def test_delivery_is_private_and_bound(self):
        tag=s.binding(TOKEN,123)
        encrypted=s.seal(s.keys(TOKEN)[0].hex(),tag,DAY,dict(DATA,opens=4,devices=3,fresh=1))
        for kind,admin,valid in [('channel',123,False),('private',456,False),('private',123,True)]:
            sent=[]
            def api(token,method,payload):
                if method=='getChatAdministrators':
                    return [{'status':'creator','user':{'id':admin,'is_bot':False}}]
                chat={'type':kind,'id':123}
                if method=='getChat':
                    return chat
                self.assertEqual(method,'sendMessage')
                self.assertEqual(payload['chat_id'],123)
                self.assertIn('Вернулись - 2',payload['text'])
                sent.append(payload)
                return {'chat':chat,'message_id':7}
            with patch.object(s,'api',api), patch('builtins.print'):
                if valid:
                    s.deliver(TOKEN,DAY,encrypted)
                else:
                    with self.assertRaises(s.Stop):
                        s.deliver(TOKEN,DAY,encrypted)
            self.assertEqual(len(sent),int(valid))


if __name__=='__main__':
    unittest.main()
