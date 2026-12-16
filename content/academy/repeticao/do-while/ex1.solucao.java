import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String senha;
        do {
            System.out.print("Senha: ");
            senha = sc.nextLine();
            if (!senha.equals("java123")) {
                System.out.println("Senha errada");
            }
        } while (!senha.equals("java123"));
        System.out.println("Acesso liberado");
    }
}
