import type { GetServerSideProps, NextPage } from 'next';

const LegacyTagPage: NextPage = () => null;

export const getServerSideProps: GetServerSideProps = async ({ params }) => {
  const tag = params?.tag ? encodeURIComponent(String(params.tag)) : '';
  return {
    redirect: {
      destination: tag ? `/explore?tag=${tag}` : '/explore',
      permanent: false,
    },
  };
};

export default LegacyTagPage;
